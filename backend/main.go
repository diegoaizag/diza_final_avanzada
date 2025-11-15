package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"diza_finalavanzada/backend/internal/api"
	"diza_finalavanzada/backend/internal/bg"
	"diza_finalavanzada/backend/internal/db"
)

func main() {
	port := getenv("PORT", "8080")
	dsn := getenv("DB_DSN", "host=localhost user=postgres password=postgres dbname=diza_finalavanzada port=5432 sslmode=disable TimeZone=UTC")
	jwtSecret := getenv("JWT_SECRET", "dev-secret")
	corsOrigin := getenv("CORS_ORIGIN", "http://localhost:3000")

	sqlDB, gormDB := db.Connect(dsn)
	db.AutoMigrate(gormDB)
	api.SeedOnce(gormDB)

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Scheduler sin Redis (usa solo la DB)
	go bg.StartSchedulers(ctx, bg.SchedulerDeps{DB: gormDB})

	s := &http.Server{
		Addr:         ":" + port,
		Handler:      api.NewRouter(gormDB, nil, []string{corsOrigin}, []byte(jwtSecret)),
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Printf("listening on :%s", port)
	if err := s.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
	_ = sqlDB.Close()
}

func getenv(k, def string) string { if v := os.Getenv(k); v != "" { return v }; return def }