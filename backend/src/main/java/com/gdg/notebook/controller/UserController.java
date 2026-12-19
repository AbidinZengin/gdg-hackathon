package com.gdg.notebook.controller;

import com.gdg.notebook.dto.*;
import com.gdg.notebook.service.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Kullanici, kutuphane (klasor + defter), hatalar, tekrarlar ve kalibrasyon. */
@RestController
@RequestMapping("/api/users/{userId}")
public class UserController {

    private final UserService userService;
    private final LibraryService libraryService;
    private final ReviewService reviewService;
    private final GlyphService glyphService;

    public UserController(UserService userService, LibraryService libraryService,
                          ReviewService reviewService, GlyphService glyphService) {
        this.userService = userService;
        this.libraryService = libraryService;
        this.reviewService = reviewService;
        this.glyphService = glyphService;
    }

    @GetMapping
    public UserDto get(@PathVariable long userId) {
        return userService.get(userId);
    }

    @PutMapping("/preferences")
    public UserDto updatePreferences(@PathVariable long userId, @RequestBody UpdatePreferencesRequest body) {
        return userService.updatePreferences(userId, body);
    }

    /** Sol panel: butun klasorler ve defterler. */
    @GetMapping("/library")
    public LibraryDto library(@PathVariable long userId) {
        return libraryService.library(userId);
    }

    @GetMapping("/mistakes")
    public List<MistakeDto> mistakes(@PathVariable long userId) {
        return reviewService.mistakesOf(userId);
    }

    /** "Bugun tekrar et" listesi. */
    @GetMapping("/reviews/today")
    public List<MistakeDto> reviewsToday(@PathVariable long userId) {
        return reviewService.today(userId);
    }

    @GetMapping("/glyphs")
    public List<GlyphDto> glyphs(@PathVariable long userId) {
        return glyphService.glyphsOf(userId);
    }

    @PutMapping("/glyphs")
    public List<GlyphDto> saveGlyphs(@PathVariable long userId, @Valid @RequestBody SaveGlyphsRequest body) {
        return glyphService.save(userId, body);
    }
}
