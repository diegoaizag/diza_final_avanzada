# 🔮 Plataforma de Gestión Alquímica Estatal  
### Proyecto Final — Programación Avanzada  
**Autor:** Diego Iza  
**Tecnologías:** Go, Next.js, PostgreSQL, Redis, Docker

---

# 📦 1. Estructura del Repositorio

diza_final_avanzada/
│
├── backend/                # API REST + SSE en Go
│   ├── internal/api        # Rutas, handlers y lógica
│   ├── internal/db         # Modelos y conexión a base de datos
│   ├── go.mod
│   └── main.go
│
├── frontend/               # Frontend Next.js (UI)
│   ├── src/pages/index.tsx
│   ├── package.json
│   └── tsconfig.json
│
├── init.sql                # Script SQL con datos de ejemplo
├── diza_final_avanzada.postman_collection.json
├── docker-compose.yml      # Orquestación completa
└── README.md               # Este documento

---

# 🐳 2. Despliegue con Docker

Requisito: **Docker Desktop activo**.

En la raíz del proyecto:

```bash
docker-compose up --build

Servicios:
	•	Frontend: http://localhost:3000
	•	Backend: http://localhost:8080
	•	Healthcheck: http://localhost:8080/healthz
	•	PostgreSQL: puerto 5432
	•	Redis: eventos y pub/sub

🧪 3. Script de inicialización (init.sql)

Incluido en la raíz:
INSERT INTO users (id, email, password_hash, role)
VALUES
  ('u1', 'supervisor@amestris.gov', 'testhash', 'SUPERVISOR'),
  ('u2', 'alquimista1@amestris.gov', 'testhash', 'ALCHEMIST');

INSERT INTO alchemists (id, name, rank, skills, active)
VALUES
  ('a1', 'Roy Mustang', 'State Alchemist', '["Alquimia de fuego"]', true),
  ('a2', 'Edward Elric', 'State Alchemist', '["Transmutación básica"]', true);

INSERT INTO materials (id, name, stock)
VALUES
  ('m1', 'Lingote de oro', 10),
  ('m2', 'Zinc', 4),
  ('m3', 'Mercurio', 23);

INSERT INTO missions (id, title)
VALUES
  ('ms1', 'Inspección de laboratorio #3'),
  ('ms2', 'Misión de prueba 4321');

INSERT INTO transmutations (id, alchemist_id, goal, status, estimated_cost)
VALUES
  ('t1', 'a2', 'Refuerzo de estructura', 'COMPLETED', 12.5);    

📘 4. Documentación del API (Postman)

En la raíz del repo se incluye:
📄 diza_final_avanzada.postman_collection.json

Contiene:
	•	Autenticación
	•	CRUD de Misiones
	•	CRUD de Materiales
	•	Gestión de Alquimistas
	•	Solicitudes de Transmutación
	•	Aprobación / Denegación
	•	SSE

Para usar:
	1.	Abrir Postman
	2.	File → Import
	3.	Seleccionar el archivo
	4.	Definir variable baseUrl = http://localhost:8080
	5.	Hacer login y copiar token a {{token}}


🎨 5. Manual de uso de la plataforma

👥 Roles

🛡️ Supervisor del Consejo
	•	Registrar alquimistas (nombre, rango, especialidad)
	•	CRUD de materiales
	•	CRUD de misiones
	•	Aprobar/denegar transmutaciones
	•	Auditoría en tiempo real

🔧 Alquimista Estatal
	•	Crear misiones
	•	Solicitar transmutaciones
	•	Ver materiales
	•	Ver estados    

🔥 6. Funcionalidades principales

✔️ CRUD completos
	•	Misiones (crear, listar, editar, eliminar)
	•	Materiales (crear, listar, editar, eliminar)

✔️ Gestión de alquileras
	•	Registro con nombre, rango y especialidad
	•	Almacenamiento en BD

✔️ Transmutaciones
	•	Solicitar con:
	•	Material
	•	Cantidad
	•	Objetivo
	•	Estados:
	•	Pendiente
	•	Aprobada
	•	Denegada
	•	Completada

✔️ Consejo de Supervisión
	•	Validar
	•	Denegar

✔️ Auditoría SSE
	•	Eventos en tiempo real

⸻

📡 7. Endpoints Principales

Autenticación
POST /auth/register  
POST /auth/login  
GET  /api/me  

Alquimistas
GET  /api/alchemists  
POST /api/alchemists  

Misiones (CRUD)
GET /api/missions  
POST /api/missions  
PUT /api/missions/{id}  
DELETE /api/missions/{id}  

Materiales (CRUD)
GET /api/materials  
POST /api/materials  
PUT /api/materials/{id}  
DELETE /api/materials/{id}  

Transmutaciones
GET /api/transmutations  
POST /api/transmutations  
POST /api/transmutations/{id}/approve  
POST /api/transmutations/{id}/reject  

GET /events

