/**
 * MODEL LAYER (MVC Architecture)
 * Chứa toàn bộ các thực thể dữ liệu (Entities), Value Objects và DTOs của hệ thống Trovio.
 * Không phụ thuộc vào framework, UI hay database.
 */

export * from "../domain/types";
export * from "../domain/chat";
export * from "../domain/provinces";
export * from "../domain/audit-labels";
export * from "../domain/sus";
export * from "../domain/riasec";
export * from "../domain/riasec-guidance";
export * from "../domain/curated-assessments";
export * from "./dtos";
