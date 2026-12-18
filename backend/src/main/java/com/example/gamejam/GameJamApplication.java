package com.example.gamejam;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/** GameJam 交付系统 · 启动类 */
@SpringBootApplication
@EnableJpaAuditing
public class GameJamApplication {
    public static void main(String[] args) {
        SpringApplication.run(GameJamApplication.class, args);
    }
}
