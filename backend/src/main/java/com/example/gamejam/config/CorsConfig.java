package com.example.gamejam.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** 全局跨域：支持静态 file:// 页面或其他端口调用接口 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry r) {
        r.addMapping("/api/**").allowedOriginPatterns("*")
         .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS").allowedHeaders("*");
        // /uploads/** 交付文件也允许跨域读取（直接双击 file:// 打开主界面时图片/下载可用）
        r.addMapping("/uploads/**").allowedOriginPatterns("*")
         .allowedMethods("GET", "HEAD", "OPTIONS").allowedHeaders("*");
    }
}
