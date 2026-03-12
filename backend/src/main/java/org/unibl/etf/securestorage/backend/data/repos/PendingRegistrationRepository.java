package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.jpa.repository.JpaRepository;
import org.unibl.etf.securestorage.backend.data.entities.PendingRegistration;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistration, UUID> {
    Optional<PendingRegistration> findByEmail(String email);
    void deleteByEmail(String email);
    void deleteByExpiresAtBefore(Instant cutoff);
}
