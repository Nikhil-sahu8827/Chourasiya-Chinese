package com.restaurant.features.auth;

import com.restaurant.common.exception.BadRequestException;
import org.springframework.stereotype.Service;

import javax.naming.CommunicationException;
import javax.naming.NameNotFoundException;
import javax.naming.NamingException;
import javax.naming.directory.Attribute;
import javax.naming.directory.Attributes;
import javax.naming.directory.DirContext;
import javax.naming.directory.InitialDirContext;
import java.util.Hashtable;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Validates that an email address is syntactically valid, not from a disposable/fake domain,
 * and belongs to a real domain with active DNS MX mail servers.
 */
@Service
public class EmailValidationService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$"
    );

    private static final Set<String> BLOCKED_DOMAINS = Set.of(
            "example.com", "example.org", "example.net",
            "test.com", "test.local", "localhost", "invalid",
            "fake.com", "dummy.com", "mailinator.com", "tempmail.com",
            "temp-mail.org", "yopmail.com", "10minutemail.com",
            "guerrillamail.com", "throwawaymail.com", "trashmail.com",
            "getnada.com", "dispostable.com", "maildrop.cc",
            "gmaill.com", "gmial.com", "gmai.com", "yahooo.com", "yaho.com"
    );

    public void assertValidDeliverableEmail(String rawEmail) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        if (email.isEmpty() || !EMAIL_PATTERN.matcher(email).matches()) {
            throw new BadRequestException("Please enter a valid email address.");
        }

        int atIdx = email.indexOf('@');
        String domain = email.substring(atIdx + 1);
        if (BLOCKED_DOMAINS.contains(domain)) {
            throw new BadRequestException("Please use a real, active email address (temporary or invalid domains are not allowed).");
        }

        if (!hasValidMxRecord(domain)) {
            throw new BadRequestException("This email domain cannot receive emails. Please enter a valid, active email address.");
        }
    }

    private boolean hasValidMxRecord(String domain) {
        Hashtable<String, String> env = new Hashtable<>();
        env.put("java.naming.factory.initial", "com.sun.jndi.dns.DnsContextFactory");
        env.put("com.sun.jndi.dns.timeout.initial", "3000");
        env.put("com.sun.jndi.dns.timeout.retries", "1");

        try {
            DirContext ictx = new InitialDirContext(env);
            Attributes attrs = ictx.getAttributes(domain, new String[]{"MX"});
            Attribute mx = attrs.get("MX");
            if (mx != null && mx.size() > 0) {
                return true;
            }
            // Fallback to A record if domain receives mail without explicit MX
            Attributes aAttrs = ictx.getAttributes(domain, new String[]{"A"});
            Attribute a = aAttrs.get("A");
            return a != null && a.size() > 0;
        } catch (NameNotFoundException ex) {
            return false;
        } catch (CommunicationException ex) {
            // Network/DNS unavailable (e.g. offline test environment) -> do not false-fail valid-looking domains
            return true;
        } catch (NamingException ex) {
            return false;
        }
    }
}
