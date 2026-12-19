package com.gdg.notebook.config;

/** Tum STOMP konu adlari tek yerde. Ayni sayfayi acan butun cihazlar ayni konulara abone olur. */
public final class Topics {
    private Topics() {}

    public static String drawings(long pageId) { return "/topic/page/" + pageId + "/drawings"; }
    public static String trace(long pageId)    { return "/topic/page/" + pageId + "/trace"; }
    public static String result(long pageId)   { return "/topic/page/" + pageId + "/result"; }
    public static String memory(long userId)   { return "/topic/user/" + userId + "/memory"; }
    public static String reviews(long userId)  { return "/topic/user/" + userId + "/reviews"; }
    public static String userTrace(long userId) { return "/topic/user/" + userId + "/trace"; }
}
