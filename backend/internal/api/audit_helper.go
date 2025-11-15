package api

import (
	"net/http"

	"gorm.io/gorm"

	"diza_finalavanzada/backend/internal/db"
)

func audit(g *gorm.DB, _ *http.Request, action, entity, entityID string, meta db.JSONB) {
	g.Create(&db.Audit{Action:action, Entity:entity, EntityID:entityID, Meta:meta})
}