package com.gdg.notebook.agent;

/** Hafiza arama sonucu. kind: MISTAKE veya CHEATSHEET_FORMULA / CHEATSHEET_CONCEPT ... */
public record MemoryHit(String kind, long id, String title, String content, Integer count) {}
