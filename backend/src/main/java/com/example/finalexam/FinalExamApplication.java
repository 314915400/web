package com.example.finalexam;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/** 启动类：期末项目后端入口。路径含中文时用 java -jar 启动，避免 mvn spring-boot:run 的中文路径坑。 */
@SpringBootApplication
@EnableJpaAuditing
public class FinalExamApplication {
    public static void main(String[] args) {
        SpringApplication.run(FinalExamApplication.class, args);
    }
}
