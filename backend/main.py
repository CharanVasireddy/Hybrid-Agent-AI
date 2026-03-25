"""
FastAPI Application Entry Point — Hybrid Intelligent Agent Backend
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.routes import router

app = FastAPI(
    title="Hybrid Intelligent Agent API",
    description="A multi-agent AI system combining A* pathfinding, Alpha-Beta game playing, and Google ADK orchestration.",
    version="1.0.0",
)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
async def root():
    return {
        "name": "Hybrid Intelligent Agent",
        "version": "1.0.0",
        "endpoints": [
            "/solve-path",
            "/solve-path-multi",
            "/play-move",
            "/hybrid-decision",
            "/update-environment",
            "/compare-algorithms",
            "/session/{id}",
            "/logs",
        ],
    }
