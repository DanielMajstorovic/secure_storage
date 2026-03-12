package org.unibl.etf.securestorage.backend.services;

import lombok.RequiredArgsConstructor;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    public void sendVerificationCode(String toEmail, String code) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setTo(toEmail);
            helper.setSubject("SecureStorage — Verification Code");
            helper.setText(buildEmailBody(code), true);

            mailSender.send(message);
        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send verification email", e);
        }
    }

    private String buildEmailBody(String code) {
        return """
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
                <div style="text-align: center; margin-bottom: 32px;">
                    <h1 style="color: #fafafa; font-size: 24px; margin: 0;">SecureStorage</h1>
                </div>
                <div style="background: #18181b; border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 32px; text-align: center;">
                    <p style="color: #a1a1aa; font-size: 14px; margin: 0 0 24px 0;">Your verification code is:</p>
                    <div style="font-size: 36px; font-weight: 700; letter-spacing: 8px; color: #818cf8; margin: 0 0 24px 0;">%s</div>
                    <p style="color: #71717a; font-size: 13px; margin: 0;">This code expires in 10 minutes.</p>
                </div>
                <p style="color: #52525b; font-size: 12px; text-align: center; margin-top: 24px;">If you didn't request this, you can safely ignore this email.</p>
            </div>
            """.formatted(code);
    }
}
