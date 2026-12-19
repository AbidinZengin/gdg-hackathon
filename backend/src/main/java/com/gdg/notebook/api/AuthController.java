package com.gdg.notebook.api;

import com.gdg.notebook.api.dto.Dtos.DemoLoginResponse;
import com.gdg.notebook.persistence.repository.UserRepository;
import com.gdg.notebook.seed.DemoDataSeeder;
import org.springframework.web.bind.annotation.*;

/** Jüri icin tek tik demo girisi. Gercek kimlik dogrulama kapsam disi. */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository users;

    public AuthController(UserRepository users) {
        this.users = users;
    }

    @PostMapping("/demo")
    public DemoLoginResponse demo() {
        var u = users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseThrow();
        return new DemoLoginResponse(u.getId(), u.getName());
    }
}
