"""Provider registry for voiceover TTS synthesis."""

from __future__ import annotations

from pathlib import Path
from typing import Callable

from .base import ProviderConfigError, ProviderMetadata, TtsProvider
from .edge_provider import EdgeTtsProvider
from .elevenlabs_provider import ElevenLabsTtsProvider
from .kokoro_provider import KokoroTtsProvider

_ProviderFactory = Callable[[Path | None, Path | None], TtsProvider]

_REGISTRY: dict[str, _ProviderFactory] = {
    "kokoro": lambda model_path, voices_path: KokoroTtsProvider(
        model_path=model_path,
        voices_path=voices_path,
    ),
    "edge": lambda _model_path, _voices_path: EdgeTtsProvider(),
    "elevenlabs": lambda _model_path, _voices_path: ElevenLabsTtsProvider(),
}


def get_provider(
    name: str,
    *,
    kokoro_model: Path | None = None,
    kokoro_voices: Path | None = None,
) -> TtsProvider:
    """Instantiate a registered TTS provider by id."""
    key = name.strip().lower()
    factory = _REGISTRY.get(key)
    if factory is None:
        supported = ", ".join(sorted(_REGISTRY))
        raise ProviderConfigError(f"Unknown TTS provider {name!r}. Supported providers: {supported}.")
    return factory(kokoro_model, kokoro_voices)


def list_providers() -> tuple[ProviderMetadata, ...]:
    """Return metadata for all registered TTS providers without requiring models or API keys."""
    return tuple(get_provider(name).metadata for name in _REGISTRY)


__all__ = [
    "get_provider",
    "list_providers",
]
