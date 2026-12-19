package com.gdg.notebook.ws;

/** Tum STOMP konu adlari tek yerde (TEAM_PLAN 4.4). */
public final class Topics {
    private Topics() {}

    public static String strokes(String roomId) { return "/topic/room/" + roomId + "/strokes"; }
    public static String trace(String roomId)   { return "/topic/room/" + roomId + "/trace"; }
    public static String result(String roomId)  { return "/topic/room/" + roomId + "/result"; }
    public static String memory(long userId)    { return "/topic/user/" + userId + "/memory"; }
    public static String reviews(long userId)   { return "/topic/user/" + userId + "/reviews"; }
}
