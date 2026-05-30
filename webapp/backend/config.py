from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    shared_dir: str = ""
    workspace_dir: str = ""
    llm_api_url: str = ""
    llm_api_key: str = ""
    port: int = 8000
    lib_version: str = "v1.0"
    prompts_version: str = "v1.0"


settings = Settings()
