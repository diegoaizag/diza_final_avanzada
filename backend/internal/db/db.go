package db

import (
	"database/sql"
	"log"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func Connect(dsn string) (*sql.DB, *gorm.DB) {
	gdb, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil { log.Fatal(err) }
	sqlDB, err := gdb.DB()
	if err != nil { log.Fatal(err) }
	return sqlDB, gdb
}
