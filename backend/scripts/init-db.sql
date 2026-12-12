-- 为各个微服务初始化独立数据库（遵循数据库按服务隔离原则）
-- portal_db 由 POSTGRES_DB 环境变量自动创建
CREATE DATABASE workspace_db;
CREATE DATABASE knowledge_db;
