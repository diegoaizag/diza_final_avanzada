package bg

import (
	"context"
	"fmt"
	"time"

	"diza_finalavanzada/backend/internal/db"
	"gorm.io/gorm"
)

type SchedulerDeps struct {
	DB *gorm.DB
}

// StartSchedulers corre tareas periódicas en segundo plano.
// - Procesa transmutaciones PENDING y las marca como COMPLETED.
// - Registra auditorías automáticas de misiones abiertas por mucho tiempo.
func StartSchedulers(ctx context.Context, deps SchedulerDeps) {
	t := time.NewTicker(60 * time.Second) // cada 60 segundos para demo
	defer t.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			runPeriodicChecks(deps.DB)
		}
	}
}

func runPeriodicChecks(g *gorm.DB) {
	now := time.Now().UTC()

	// 1) Procesar transmutaciones pendientes "antiguas"
	var pending []db.Transmutation
	if err := g.Where("status = ? AND created_at < ?", "PENDING", now.Add(-1*time.Minute)).
		Find(&pending).Error; err != nil {
		fmt.Println("[bg] error loading pending transmutations:", err)
	} else {
		for _, tr := range pending {
			tr.Status = "COMPLETED"
			if err := g.Save(&tr).Error; err != nil {
				fmt.Println("[bg] error completing transmutation", tr.ID, ":", err)
				continue
			}
			g.Create(&db.Audit{
				Action:   "TRANSMUTATION_COMPLETED",
				Entity:   "transmutations",
				EntityID: tr.ID,
				Meta:     db.JSONB{"auto": true},
			})
		}
	}

	// 2) Detectar misiones que llevan mucho tiempo abiertas
	var staleMissions []db.Mission
	if err := g.Where("status <> ? AND created_at < ?", "CLOSED", now.Add(-24*time.Hour)).
		Find(&staleMissions).Error; err != nil {
		fmt.Println("[bg] error loading stale missions:", err)
	} else {
		for _, m := range staleMissions {
			g.Create(&db.Audit{
				Action:   "MISSION_STALE",
				Entity:   "missions",
				EntityID: m.ID,
				Meta:     db.JSONB{"status": m.Status},
			})
		}
	}
}