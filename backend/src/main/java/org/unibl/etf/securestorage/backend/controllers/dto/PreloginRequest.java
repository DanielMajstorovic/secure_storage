package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record PreloginRequest(
        @NotBlank @Email String email
) {}
