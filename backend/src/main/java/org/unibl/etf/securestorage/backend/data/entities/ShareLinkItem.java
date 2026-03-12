package org.unibl.etf.securestorage.backend.data.entities;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "share_link_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShareLinkItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID shareLinkId;

    @Column(nullable = false)
    private UUID fileId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String encryptedFileKey;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String fileKeyIv;
}
