package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.jpa.repository.JpaRepository;
import org.unibl.etf.securestorage.backend.data.entities.PendingRecovery;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface PendingRecoveryRepository extends JpaRepository<PendingRecovery, UUID> {
    Optional<PendingRecovery> findByEmail(String email);
    void deleteByEmail(String email);
    void deleteByExpiresAtBefore(Instant cutoff);
}
