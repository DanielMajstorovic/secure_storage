package org.unibl.etf.securestorage.backend.services;

import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.unibl.etf.securestorage.backend.controllers.dto.*;
import org.unibl.etf.securestorage.backend.data.entities.PendingRecovery;
import org.unibl.etf.securestorage.backend.data.entities.PendingRegistration;
import org.unibl.etf.securestorage.backend.data.entities.User;
import org.unibl.etf.securestorage.backend.data.repos.PendingRecoveryRepository;
import org.unibl.etf.securestorage.backend.data.repos.PendingRegistrationRepository;
import org.unibl.etf.securestorage.backend.data.repos.UserRepository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PendingRegistrationRepository pendingRegistrationRepository;
    private final PendingRecoveryRepository pendingRecoveryRepository;
    private final EmailService emailService;

    @Transactional
    public String register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.email())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }

        SecureRandom random = new SecureRandom();
        String code = String.valueOf(100000 + random.nextInt(900000));
        String hashedCode = Base64.getEncoder().encodeToString(sha256(code.getBytes(StandardCharsets.UTF_8)));

        PendingRegistration pending = pendingRegistrationRepository.findByEmail(request.email())
                .orElse(PendingRegistration.builder().email(request.email()).build());

        pending.setEncryptedMasterKey(request.encryptedMasterKey());
        pending.setIv(request.iv());
        pending.setSalt(request.salt());
        pending.setHak(request.hak());
        pending.setVerificationCode(hashedCode);
        pending.setExpiresAt(Instant.now().plusSeconds(600));

        pendingRegistrationRepository.save(pending);
        emailService.sendVerificationCode(request.email(), code);

        return request.email();
    }

    @Transactional
    public void verifyRegistration(VerifyRegistrationRequest request) {
        PendingRegistration pending = pendingRegistrationRepository.findByEmail(request.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No pending registration found"));

        if (Instant.now().isAfter(pending.getExpiresAt())) {
            throw new ResponseStatusException(HttpStatus.GONE, "Verification code has expired");
        }

        String hashedInput = Base64.getEncoder().encodeToString(sha256(request.code().getBytes(StandardCharsets.UTF_8)));
        if (!MessageDigest.isEqual(hashedInput.getBytes(StandardCharsets.UTF_8), pending.getVerificationCode().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid verification code");
        }

        User user = User.builder()
                .email(pending.getEmail())
                .encryptedMasterKey(pending.getEncryptedMasterKey())
                .iv(pending.getIv())
                .salt(pending.getSalt())
                .hak(pending.getHak())
                .build();

        userRepository.save(user);
        pendingRegistrationRepository.deleteByEmail(request.email());
    }

    public PreloginResponse prelogin(String email) {
        return userRepository.findByEmail(email)
                .map(user -> new PreloginResponse(user.getSalt()))
                .orElseGet(() -> new PreloginResponse(generateFakeSalt(email)));
    }

    public LoginResponse login(LoginRequest request, HttpSession session) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new SecurityException("Invalid credentials"));

        byte[] dakBytes = Base64.getDecoder().decode(request.dak());
        byte[] computedHak = sha256(dakBytes);
        byte[] storedHak = Base64.getDecoder().decode(user.getHak());

        if (!MessageDigest.isEqual(computedHak, storedHak)) {
            throw new SecurityException("Invalid credentials");
        }

        session.setAttribute("userId", user.getId().toString());

        return new LoginResponse(
                user.getEncryptedMasterKey(),
                user.getIv(),
                user.getSalt()
        );
    }

    public UserResponse getCurrentUser(HttpSession session) {
        String userId = (String) session.getAttribute("userId");
        if (userId == null) {
            throw new SecurityException("Not authenticated");
        }

        User user = userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new SecurityException("User not found"));

        return new UserResponse(user.getId(), user.getEmail());
    }

    public void logout(HttpSession session) {
        session.invalidate();
    }

    public void setRecoveryKey(SetRecoveryKeyRequest request, HttpSession session) {
        User user = getAuthenticatedUser(session);
        user.setRecoveryEncryptedMasterKey(request.recoveryEncryptedMasterKey());
        user.setRecoveryIv(request.recoveryIv());
        userRepository.save(user);
    }

    public boolean hasRecoveryKey(HttpSession session) {
        User user = getAuthenticatedUser(session);
        return user.getRecoveryEncryptedMasterKey() != null;
    }

    public void changePassword(ChangePasswordRequest request, HttpSession session) {
        User user = getAuthenticatedUser(session);

        byte[] dakBytes = Base64.getDecoder().decode(request.oldDak());
        byte[] computedHak = sha256(dakBytes);
        byte[] storedHak = Base64.getDecoder().decode(user.getHak());

        if (!MessageDigest.isEqual(computedHak, storedHak)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Current password is incorrect");
        }

        user.setEncryptedMasterKey(request.encryptedMasterKey());
        user.setIv(request.iv());
        user.setSalt(request.salt());
        user.setHak(request.hak());
        userRepository.save(user);
    }

    @Transactional
    public RecoveryDataResponse requestRecovery(String email) {
        User user = userRepository.findByEmail(email).orElse(null);

        if (user == null || user.getRecoveryEncryptedMasterKey() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No recovery key configured for this account");
        }

        SecureRandom random = new SecureRandom();
        String code = String.valueOf(100000 + random.nextInt(900000));
        String hashedCode = Base64.getEncoder().encodeToString(sha256(code.getBytes(StandardCharsets.UTF_8)));

        PendingRecovery pending = pendingRecoveryRepository.findByEmail(email)
                .orElse(PendingRecovery.builder().email(email).build());

        pending.setVerificationCode(hashedCode);
        pending.setExpiresAt(Instant.now().plusSeconds(600));
        pendingRecoveryRepository.save(pending);

        emailService.sendVerificationCode(email, code);

        return new RecoveryDataResponse(
                user.getRecoveryEncryptedMasterKey(),
                user.getRecoveryIv()
        );
    }

    @Transactional
    public void resetWithRecovery(ResetWithRecoveryRequest request) {
        PendingRecovery pending = pendingRecoveryRepository.findByEmail(request.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No pending recovery found"));

        if (Instant.now().isAfter(pending.getExpiresAt())) {
            throw new ResponseStatusException(HttpStatus.GONE, "Verification code has expired");
        }

        String hashedCode = Base64.getEncoder().encodeToString(sha256(request.code().getBytes(StandardCharsets.UTF_8)));
        if (!MessageDigest.isEqual(hashedCode.getBytes(StandardCharsets.UTF_8), pending.getVerificationCode().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid verification code");
        }

        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        user.setEncryptedMasterKey(request.encryptedMasterKey());
        user.setIv(request.iv());
        user.setSalt(request.salt());
        user.setHak(request.hak());
        user.setRecoveryEncryptedMasterKey(request.recoveryEncryptedMasterKey());
        user.setRecoveryIv(request.recoveryIv());
        userRepository.save(user);

        pendingRecoveryRepository.deleteByEmail(request.email());
    }

    private User getAuthenticatedUser(HttpSession session) {
        String userId = (String) session.getAttribute("userId");
        if (userId == null) {
            throw new SecurityException("Not authenticated");
        }
        return userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new SecurityException("User not found"));
    }

    private String generateFakeSalt(String email) {
        byte[] hash = sha256(("fake-salt-seed:" + email).getBytes(StandardCharsets.UTF_8));
        byte[] fakeSalt = Arrays.copyOf(hash, 16);
        return Base64.getEncoder().encodeToString(fakeSalt);
    }

    private byte[] sha256(byte[] input) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }
}
