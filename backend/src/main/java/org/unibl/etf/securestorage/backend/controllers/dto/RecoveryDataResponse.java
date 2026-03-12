package org.unibl.etf.securestorage.backend.controllers.dto;

public record RecoveryDataResponse(
        String recoveryEncryptedMasterKey,
        String recoveryIv
) {}
