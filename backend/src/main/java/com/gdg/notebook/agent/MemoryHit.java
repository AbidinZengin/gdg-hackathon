package com.gdg.notebook.agent;

/**
 * Hafiza arama sonucu.
 * kind: CHEATSHEET_FORMULA / CHEATSHEET_HIGHLIGHT / CHEATSHEET_CONCEPT / MISTAKE_ERROR / MISTAKE_MISSING
 * source: kaydin bulundugu defterin adi (baska defterden geldiyse atif icin).
 */
public record MemoryHit(String kind, long id, String title, String content, Integer count, String source) {}
