package com.gdg.notebook.service;

import com.gdg.notebook.dto.UpdatePreferencesRequest;
import com.gdg.notebook.dto.UserDto;
import com.gdg.notebook.entity.User;
import com.gdg.notebook.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {

    private final UserRepository users;

    public UserService(UserRepository users) {
        this.users = users;
    }

    public User find(long userId) {
        return users.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user"));
    }

    @Transactional(readOnly = true)
    public UserDto get(long userId) {
        return UserDto.of(find(userId));
    }

    @Transactional
    public UserDto updatePreferences(long userId, UpdatePreferencesRequest req) {
        User u = find(userId);
        if (req.language() != null) u.setLanguage(req.language());
        if (req.level() != null) u.setLevel(req.level());
        if (req.feedbackStyle() != null) u.setFeedbackStyle(req.feedbackStyle());
        return UserDto.of(u);
    }
}
