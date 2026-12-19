package com.gdg.notebook.dto;

import com.gdg.notebook.entity.User;

import java.time.Instant;

public record UserDto(long id, String name, String language, String level, String feedbackStyle, Instant calibratedAt) {
    public static UserDto of(User u) {
        return new UserDto(u.getId(), u.getName(), u.getLanguage(), u.getLevel(), u.getFeedbackStyle(), u.getCalibratedAt());
    }
}
