package br.cesar.vacinas.config;

import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

public final class AppConfig {
    private static final Properties props = new Properties();

    public static void carregar() throws Exception {
        try (Reader r = Files.newBufferedReader(Path.of("config/app.properties"), StandardCharsets.UTF_8)) {
            props.load(r);
        }
    }

    public static String get(String chave) { return props.getProperty(chave); }

    public static String senha() {
        String env = System.getenv("DB_PASSWORD");
        return env != null ? env : get("db.password");
    }

    public static int porta() { return Integer.parseInt(props.getProperty("server.port", "8080")); }

    public static String host() {
        String env = System.getenv("SERVER_HOST");
        if (env != null && !env.isBlank()) return env;
        return props.getProperty("server.host", "127.0.0.1");
    }
}
