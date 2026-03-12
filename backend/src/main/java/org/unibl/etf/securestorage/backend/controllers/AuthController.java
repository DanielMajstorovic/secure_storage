package org.unibl.etf.securestorage.backend.controllers;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.unibl.etf.securestorage.backend.controllers.dto.*;
import org.unibl.etf.securestorage.backend.services.AuthService;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@Valid @RequestBody RegisterRequest request) {
        String email = authService.register(request);
        return ResponseEntity.ok(Map.of("email", email));
    }

    @PostMapping("/verify-registration")
    public ResponseEntity<Void> verifyRegistration(@Valid @RequestBody VerifyRegistrationRequest request) {
        authService.verifyRegistration(request);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PostMapping("/prelogin")
    public ResponseEntity<PreloginResponse> prelogin(@Valid @RequestBody PreloginRequest request) {
        return ResponseEntity.ok(authService.prelogin(request.email()));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request, HttpSession session) {
        return ResponseEntity.ok(authService.login(request, session));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpSession session) {
        authService.logout(session);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(HttpSession session) {
        return ResponseEntity.ok(authService.getCurrentUser(session));
    }

    // Recovery key

    @PostMapping("/set-recovery-key")
    public ResponseEntity<Void> setRecoveryKey(@Valid @RequestBody SetRecoveryKeyRequest request, HttpSession session) {
        authService.setRecoveryKey(request, session);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/recovery-key-status")
    public ResponseEntity<Map<String, Boolean>> recoveryKeyStatus(HttpSession session) {
        return ResponseEntity.ok(Map.of("hasRecoveryKey", authService.hasRecoveryKey(session)));
    }

    // Change password

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request, HttpSession session) {
        authService.changePassword(request, session);
        return ResponseEntity.ok().build();
    }

    // Password reset with recovery key

    @PostMapping("/request-recovery")
    public ResponseEntity<RecoveryDataResponse> requestRecovery(@Valid @RequestBody RequestRecoveryRequest request) {
        return ResponseEntity.ok(authService.requestRecovery(request.email()));
    }

    @PostMapping("/reset-with-recovery")
    public ResponseEntity<Void> resetWithRecovery(@Valid @RequestBody ResetWithRecoveryRequest request) {
        authService.resetWithRecovery(request);
        return ResponseEntity.ok().build();
    }
}
