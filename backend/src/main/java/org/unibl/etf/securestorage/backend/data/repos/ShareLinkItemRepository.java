package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.jpa.repository.JpaRepository;
import org.unibl.etf.securestorage.backend.data.entities.ShareLinkItem;

import java.util.List;
import java.util.UUID;

public interface ShareLinkItemRepository extends JpaRepository<ShareLinkItem, UUID> {
    List<ShareLinkItem> findByShareLinkId(UUID shareLinkId);
    void deleteByShareLinkId(UUID shareLinkId);
}
