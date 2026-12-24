-- Hose Scope module removed at the client's request (2026-12-23):
-- Borescope is the only tube-inspection module. The HoseScopeInspection and
-- HoseScopePhoto tables (and any Hose Scope report rows) are dropped.
DROP TABLE IF EXISTS "HoseScopePhoto";
DROP TABLE IF EXISTS "HoseScopeInspection";
