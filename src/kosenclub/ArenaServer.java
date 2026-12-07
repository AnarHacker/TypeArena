package kosenclub;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.Executors;

/** Standalone HTTP server for the KosenClub Typing Arena. */
public final class ArenaServer {
    private final TypingGame game = new TypingGame();
    private final Map<String, byte[]> assets;
    private ArenaServer(Path web) throws IOException {
        assets = Map.of("/", Files.readAllBytes(web.resolve("index.html")),
            "/typing", Files.readAllBytes(web.resolve("index.html")),
            "/typing.css", Files.readAllBytes(web.resolve("typing.css")),
            "/arena.js", Files.readAllBytes(web.resolve("arena.js")),
            "/calculator.js", Files.readAllBytes(web.resolve("calculator.js")),
            "/favicon.svg", Files.readAllBytes(web.resolve("favicon.svg")),
            "/gorillatype.svg", Files.readAllBytes(web.resolve("gorillatype.svg")));
    }
    public static void main(String[] args) throws IOException {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "10000"));
        var server = HttpServer.create(new InetSocketAddress("0.0.0.0", port), 64);
        server.createContext("/", new ArenaServer(Path.of(args.length == 0 ? "web" : args[0]))::handle);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
        System.out.println("Typing Arena listening on port " + port);
    }

    private void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            var headers=exchange.getResponseHeaders();
            headers.set("Content-Security-Policy", "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
            headers.set("X-Content-Type-Options", "nosniff"); headers.set("Referrer-Policy", "same-origin"); headers.set("Cache-Control", "no-store");
            String path=exchange.getRequestURI().getPath();
            if(exchange.getRequestMethod().equals("GET")) { get(exchange,path); return; }
            if(!exchange.getRequestMethod().equals("POST")) { headers.set("Allow","GET, POST"); send(exchange,405,"text/plain; charset=utf-8","Method not allowed."); return; }
            String host=exchange.getRequestHeaders().getFirst("Host"), origin=exchange.getRequestHeaders().getFirst("Origin");
            String scheme=host!=null&&host.startsWith("localhost")?"http://":"https://";
            if(host==null||origin==null||!origin.equals(scheme+host)) { send(exchange,403,"application/json; charset=utf-8","{\"error\":\"Open the game site and try again.\"}"); return; }
            String type=exchange.getRequestHeaders().getFirst("Content-Type");
            if(type==null||!type.split(";",2)[0].strip().equalsIgnoreCase("application/x-www-form-urlencoded")) { send(exchange,415,"application/json; charset=utf-8","{\"error\":\"Unsupported request.\"}"); return; }
            byte[] body=exchange.getRequestBody().readNBytes(8193);
            if(body.length>8192) { send(exchange,413,"application/json; charset=utf-8","{\"error\":\"Request is too large.\"}"); return; }
            String action=switch(path) { case "/api/create"->"/typing/create"; case "/api/join"->"/typing/join"; case "/api/start"->"/typing/start"; case "/api/progress"->"/typing/progress"; case "/api/score"->"/typing/score"; default->""; };
            if(action.isEmpty()) { send(exchange,404,"application/json; charset=utf-8","{\"error\":\"Action not found.\"}"); return; }
            try { send(exchange,200,"application/json; charset=utf-8",game.action(action,params(new String(body,StandardCharsets.UTF_8)))); }
            catch(HttpFailure error) { send(exchange,error.status(),"application/json; charset=utf-8","{\"error\":"+quote(error.getMessage())+"}"); }
            catch(RuntimeException error) { send(exchange,400,"application/json; charset=utf-8","{\"error\":\"Invalid request. Please check your input.\"}"); }
        }
    }
    private void get(HttpExchange exchange,String path) throws IOException {
        if(assets.containsKey(path)) { String type=path.endsWith(".css")?"text/css; charset=utf-8":path.endsWith(".js")?"text/javascript; charset=utf-8":path.endsWith(".svg")?"image/svg+xml":"text/html; charset=utf-8"; send(exchange,200,type,assets.get(path)); return; }
        var query=params(exchange.getRequestURI().getRawQuery());
        String result=switch(path) { case "/api/room"->game.snapshot(query); case "/api/solo"->game.soloPrompt(query); case "/api/leaderboard"->game.leaderboard(query); default->null; };
        if(result==null) send(exchange,404,"text/plain; charset=utf-8","Not found."); else send(exchange,200,"application/json; charset=utf-8",result);
    }
    private static Map<String,String> params(String raw) {
        var values=new LinkedHashMap<String,String>(); if(raw==null)return values;
        for(String item:raw.split("&")){int split=item.indexOf('=');String key=split<0?item:item.substring(0,split),value=split<0?"":item.substring(split+1);values.put(decode(key),decode(value));} return values;
    }
    private static String decode(String value) { return URLDecoder.decode(value,StandardCharsets.UTF_8); }
    private static String quote(String value) { return "\""+value.replace("\\","\\\\").replace("\"","\\\"").replace("\n","\\n")+"\""; }
    private static void send(HttpExchange exchange,int status,String type,String content) throws IOException { send(exchange,status,type,content.getBytes(StandardCharsets.UTF_8)); }
    private static void send(HttpExchange exchange,int status,String type,byte[] content) throws IOException { exchange.getResponseHeaders().set("Content-Type",type);exchange.sendResponseHeaders(status,content.length);exchange.getResponseBody().write(content); }
}
