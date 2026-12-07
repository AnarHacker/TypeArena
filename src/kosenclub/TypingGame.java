package kosenclub;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Short lived, in-memory multiplayer typing rooms. */
final class TypingGame {
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final String[] WORD_POOL = ("bright morning sunlight moves across the quiet campus while friends gather "
        + "near the library and open their notebooks for a quick typing race take a steady breath "
        + "keep your hands relaxed watch the next word and build a smooth rhythm one letter at a time "
        + "small accurate steps can become a fast confident flow when you practice together every day "
        + "the team cheers as each player follows the same line of words toward the finish").split(" ");
    private static final String[] SENTENCES = {"Practice a little every day and your fingers will find a faster rhythm.",
        "Friends race together, share the same words, and celebrate every new personal best.",
        "Stay calm, focus on accuracy, and let your typing speed grow naturally."};
    private static final SecureRandom RANDOM = new SecureRandom();
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final java.util.List<Score> scores = new java.util.concurrent.CopyOnWriteArrayList<>();

    synchronized String action(String path, Map<String, String> form) {
        return switch (path) {
            case "/typing/create" -> create(name(form), mode(form.get("mode")));
            case "/typing/join" -> join(form.getOrDefault("code", "").strip().toUpperCase(), name(form));
            case "/typing/start" -> start(room(form), player(form));
            case "/typing/progress" -> progress(room(form), player(form), integer(form.get("correct")));
            case "/typing/score" -> submitScore(name(form), mode(form.get("mode")), integer(form.get("wpm")));
            default -> throw new HttpFailure(404, "That typing game action could not be found.");
        };
    }

    synchronized String snapshot(Map<String, String> query) {
        Room room = rooms.get(query.getOrDefault("code", "").strip().toUpperCase());
        if (room == null || !valid(room, query.getOrDefault("player", ""))) return "{\"error\":\"Room not found. Check the code and join again.\"}";
        return json(room);
    }

    synchronized String soloPrompt(Map<String, String> query) {
        String mode = mode(query.get("mode"));
        return "{\"mode\":" + quote(mode) + ",\"prompt\":" + quote(prompt(mode)) + "}";
    }

    synchronized String leaderboard(Map<String, String> query) {
        String mode = query.getOrDefault("mode", "all");
        var ranked = scores.stream().filter(s -> mode.equals("all") || s.mode.equals(mode))
            .sorted(Comparator.comparingInt((Score s) -> s.wpm).reversed().thenComparingLong(s -> s.at)).limit(20).toList();
        StringBuilder out = new StringBuilder("{\"scores\":[");
        for (int i=0;i<ranked.size();i++) { Score s=ranked.get(i); if(i>0)out.append(',');
            out.append("{\"name\":").append(quote(s.name)).append(",\"mode\":").append(quote(s.mode))
                .append(",\"wpm\":").append(s.wpm).append('}'); }
        return out.append("]}").toString();
    }

    private String submitScore(String name, String mode, int wpm) {
        if (wpm < 1 || wpm > 300) throw new HttpFailure(400, "That score is outside the leaderboard range.");
        scores.add(new Score(name, mode, wpm, System.currentTimeMillis()));
        return "{\"saved\":true}";
    }

    private String create(String name, String mode) {
        Room room;
        do { room = new Room(code(), name, mode, prompt(mode)); } while (rooms.containsKey(room.code));
        rooms.entrySet().removeIf(entry -> System.currentTimeMillis() - entry.getValue().createdAt > 3_600_000);
        rooms.put(room.code, room);
        return "{\"code\":" + quote(room.code) + ",\"player\":" + quote(room.host) + ",\"mode\":" + quote(mode) + "}";
    }

    private String join(String code, String name) {
        Room room = rooms.get(code);
        if (room == null || room.startedAt > 0 || room.players.size() >= 8) throw new HttpFailure(400, "Room code expired or the lobby is full.");
        String id = token();
        room.players.put(id, new Player(id, name));
        return "{\"code\":" + quote(code) + ",\"player\":" + quote(id) + ",\"mode\":" + quote(room.mode) + "}";
    }

    private String start(Room room, String id) {
        if (!room.host.equals(id)) throw new HttpFailure(403, "Only the lobby host can start the race.");
        if (room.players.size() < 2) throw new HttpFailure(400, "Invite at least one friend before starting.");
        if (room.startedAt == 0) room.startedAt = System.currentTimeMillis();
        return json(room);
    }

    private String progress(Room room, String id, int correct) {
        if (room.startedAt == 0) throw new HttpFailure(400, "The host has not started the race yet.");
        Player player = room.players.get(id);
        player.correct = Math.max(player.correct, Math.min(room.prompt.length(), correct));
        if (player.correct == room.prompt.length() && player.finishedAt == 0) {
            player.finishedAt = System.currentTimeMillis();
            int wpm = Math.min(300, score(player.correct, player.finishedAt - room.startedAt));
            if (wpm > 0) scores.add(new Score(player.name, room.mode, wpm, player.finishedAt));
        }
        if (room.players.values().stream().allMatch(item -> item.finishedAt > 0) && room.endedAt == 0) room.endedAt = System.currentTimeMillis();
        return json(room);
    }

    private String json(Room room) {
        long now = System.currentTimeMillis();
        StringBuilder out = new StringBuilder("{\"code\":").append(quote(room.code)).append(",\"started\":")
            .append(room.startedAt > 0).append(",\"elapsed\":")
            .append(room.startedAt == 0 ? 0 : Math.max(0, (now - room.startedAt) / 1000)).append(",\"prompt\":")
            .append(quote(room.prompt)).append(",\"mode\":").append(quote(room.mode)).append(",\"players\":[");
        var players = new ArrayList<>(room.players.values());
        players.sort(Comparator.comparingInt((Player p) -> p.correct).reversed());
        for (int i = 0; i < players.size(); i++) {
            Player p = players.get(i);
            if (i > 0) out.append(',');
            long seconds = p.finishedAt > 0 ? p.finishedAt - room.startedAt : now - room.startedAt;
            int wpm = score(p.correct, seconds);
            out.append("{\"name\":").append(quote(p.name)).append(",\"words\":").append(p.correct)
                .append(",\"wpm\":").append(wpm).append(",\"finished\":").append(p.finishedAt > 0).append('}');
        }
        return out.append("]}").toString();
    }

    private static boolean valid(Room room, String id) { return room.players.containsKey(id); }
    private Room room(Map<String, String> form) {
        Room room = rooms.get(form.getOrDefault("code", "").strip().toUpperCase());
        if (room == null || !valid(room, player(form))) throw new HttpFailure(403, "That room code or player token has expired.");
        return room;
    }
    private static String player(Map<String, String> f) { return f.getOrDefault("player", ""); }
    private static String name(Map<String, String> f) {
        String value = f.getOrDefault("name", "").strip();
        if (value.isEmpty() || value.length() > 20 || !value.matches("[\\p{L}\\p{N} _-]+")) throw new HttpFailure(400, "Choose a 1–20 character nickname.");
        return value;
    }
    private static int integer(String value) {
        try { return Integer.parseInt(value); } catch (RuntimeException e) { throw new HttpFailure(400, "Invalid typing progress."); }
    }
    private static int score(int chars, long elapsedMs) { return elapsedMs <= 0 ? 0 : (int)Math.round(chars * 12_000.0 / elapsedMs); }
    private static String mode(String value) {
        if (value == null || value.isBlank()) return "words10";
        if (!value.equals("words10") && !value.equals("sentence")) throw new HttpFailure(400, "Choose 10 words or a sentence.");
        return value;
    }
    private static String prompt(String mode) {
        if (mode.equals("sentence")) return SENTENCES[RANDOM.nextInt(SENTENCES.length)];
        var words = new ArrayList<String>(java.util.List.of(WORD_POOL)); java.util.Collections.shuffle(words, RANDOM);
        return String.join(" ", words.subList(0, 10));
    }
    private static String code() { StringBuilder s = new StringBuilder(5); for (int i=0;i<5;i++) s.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length()))); return s.toString(); }
    private static String token() { StringBuilder s = new StringBuilder(32); for (int i=0;i<32;i++) s.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length()))); return s.toString(); }
    private static String quote(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }
    private record Score(String name, String mode, int wpm, long at) { }

    private static final class Room {
        final String code; final String host; final long createdAt = System.currentTimeMillis(); final Map<String, Player> players = new ConcurrentHashMap<>();
        long startedAt; long endedAt;
        final String mode; final String prompt;
        Room(String code, String hostName, String mode, String prompt) { this.code = code; this.mode=mode; this.prompt=prompt; host = token(); players.put(host, new Player(host, hostName)); }
    }
    private static final class Player {
        final String id; final String name; int correct; long finishedAt;
        Player(String id, String name) { this.id=id; this.name=name; }
    }
}
