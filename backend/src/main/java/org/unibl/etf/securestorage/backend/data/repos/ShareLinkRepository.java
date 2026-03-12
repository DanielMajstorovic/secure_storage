package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.jpa.repository.JpaRepository;
import org.unibl.etf.securestorage.backend.data.entities.ShareLink;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShareLinkRepository extends JpaRepository<ShareLink, UUID> {
    Optional<ShareLink> findByToken(String token);
    List<ShareLink> findByOwnerIdOrderByCreatedAtDesc(UUID ownerId);
    Optional<ShareLink> findByIdAndOwnerId(UUID id, UUID ownerId);
}
