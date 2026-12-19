package com.gdg.notebook.api;

import com.gdg.notebook.api.dto.Dtos.*;
import com.gdg.notebook.persistence.entity.Page;
import com.gdg.notebook.persistence.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/courses")
public class CourseController {

    private final CourseRepository courses;
    private final CheatSheetItemRepository cheatSheet;
    private final MistakeRepository mistakes;
    private final PageRepository pages;

    public CourseController(CourseRepository courses, CheatSheetItemRepository cheatSheet,
                            MistakeRepository mistakes, PageRepository pages) {
        this.courses = courses;
        this.cheatSheet = cheatSheet;
        this.mistakes = mistakes;
        this.pages = pages;
    }

    @GetMapping
    public List<CourseDto> list(@RequestParam long userId) {
        return courses.findByUserIdOrderByNameAsc(userId).stream().map(CourseDto::of).toList();
    }

    @GetMapping("/{id}/cheatsheet")
    public List<CheatSheetItemDto> cheatSheet(@PathVariable long id) {
        return cheatSheet.findByCourseIdOrderByKindAscUpdatedAtDesc(id).stream().map(CheatSheetItemDto::of).toList();
    }

    @GetMapping("/{id}/mistakes")
    public List<MistakeDto> mistakes(@PathVariable long id) {
        return mistakes.findByCourseIdOrderBySeverityDescLastSeenDesc(id).stream().map(MistakeDto::of).toList();
    }

    @GetMapping("/{id}/pages")
    @Transactional(readOnly = true)
    public List<PageDto> pages(@PathVariable long id) {
        return pages.findByCourseIdOrderByUpdatedAtDesc(id).stream().map(PageDto::of).toList();
    }

    @PostMapping("/{id}/pages")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PageDto createPage(@PathVariable long id, @RequestBody(required = false) CreatePageRequest body) {
        var course = courses.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        String title = body != null && body.title() != null ? body.title() : "Yeni sayfa";
        return PageDto.of(pages.save(new Page(course, title)));
    }
}
