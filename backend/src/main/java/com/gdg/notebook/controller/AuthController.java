package com.gdg.notebook.controller;

import com.gdg.notebook.dto.DemoLoginResponse;
import com.gdg.notebook.service.AuthService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/demo")
    public DemoLoginResponse demo() {
        return authService.demoLogin();
    }
}
