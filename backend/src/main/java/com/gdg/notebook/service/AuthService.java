package com.gdg.notebook.service;

import com.gdg.notebook.dto.DemoLoginResponse;
import com.gdg.notebook.repository.UserRepository;
import com.gdg.notebook.seed.DemoDataSeeder;
import org.springframework.stereotype.Service;

/** Jüri icin tek tik demo girisi. Gercek kimlik dogrulama kapsam disi. */
@Service
public class AuthService {

    private final UserRepository users;

    public AuthService(UserRepository users) {
        this.users = users;
    }

    public DemoLoginResponse demoLogin() {
        var u = users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseThrow();
        return new DemoLoginResponse(u.getId(), u.getName());
    }
}
