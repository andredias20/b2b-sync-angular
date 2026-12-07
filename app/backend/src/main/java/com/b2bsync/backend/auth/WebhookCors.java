package com.b2bsync.backend.auth;

import java.util.List;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.*;
import org.springframework.core.Ordered;
import org.springframework.web.cors.*;
import org.springframework.web.filter.CorsFilter;

@Configuration
public class WebhookCors {
  @Bean
  FilterRegistrationBean<CorsFilter> webhookCorsFilter() {
    var policy = new CorsConfiguration();
    policy.setAllowedOrigins(List.of("*"));
    policy.setAllowedMethods(List.of("POST"));
    policy.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    var routes = new UrlBasedCorsConfigurationSource();
    routes.registerCorsConfiguration("/integrations/*/webhooks", policy);
    var registration = new FilterRegistrationBean<>(new CorsFilter(routes));
    registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
    return registration;
  }
}
