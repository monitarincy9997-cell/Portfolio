-- Run this once against your RDS MySQL 8.x database (see README, Step 4).
-- Passwords are NOT stored here. Amazon Cognito manages passwords.

CREATE DATABASE IF NOT EXISTS portfolio
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE portfolio;

CREATE TABLE IF NOT EXISTS users (
  cognito_sub   CHAR(36)      NOT NULL,                         -- Cognito user id (the "sub" claim)
  full_name     VARCHAR(80)   NOT NULL,
  email         VARCHAR(254)  NOT NULL,
  status        ENUM('pending','active','disabled') NOT NULL DEFAULT 'pending',
  registered_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at TIMESTAMP     NULL DEFAULT NULL,
  PRIMARY KEY (cognito_sub),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- Least-privilege account for the backend (change the password!).
-- CREATE USER 'portfolio_app'@'%' IDENTIFIED BY 'a-long-random-password';
-- GRANT SELECT, INSERT, UPDATE ON portfolio.users TO 'portfolio_app'@'%';
