# --- Builder ---
FROM golang:1.22-alpine AS builder
WORKDIR /app

# Copiamos mod y sum primero para cachear dependencias
COPY go.mod go.sum ./
RUN go mod download

# Copiamos el código
COPY . .

# MUY IMPORTANTE: asegura que los imports queden reflejados en go.mod/go.sum
RUN go mod tidy

# Build estático
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o server ./

# --- Runtime minimal ---
FROM gcr.io/distroless/base-debian12
WORKDIR /app
COPY --from=builder /app/server /app/server

# Opcional: baja privilegios si quieres
# USER nonroot:nonroot

EXPOSE 8080
ENTRYPOINT ["/app/server"]