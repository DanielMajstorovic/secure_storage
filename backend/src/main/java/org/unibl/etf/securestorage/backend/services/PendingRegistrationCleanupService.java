package org.unibl.etf.securestorage.backend.services;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.unibl.etf.securestorage.backend.data.repos.PendingRecoveryRepository;
import org.unibl.etf.securestorage.backend.data.repos.PendingRegistrationRepository;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class PendingRegistrationCleanupService {

    private final PendingRegistrationRepository pendingRegistrationRepository;
    private final PendingRecoveryRepository pendingRecoveryRepository;

    @Scheduled(cron = "0 0 3 * * *")
    @Transactional
    public void cleanupExpired() {
        Instant now = Instant.now();
        pendingRegistrationRepository.deleteByExpiresAtBefore(now);
        pendingRecoveryRepository.deleteByExpiresAtBefore(now);
    }
}
