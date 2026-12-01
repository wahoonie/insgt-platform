FROM mcr.microsoft.com/devcontainers/base:debian

# System dependencies for Ruby/Rails compilation
RUN apt-get update && apt-get install -y \
    build-essential \
    libssl-dev \
    libreadline-dev \
    zlib1g-dev \
    libffi-dev \
    libyaml-dev \
    libgdbm-dev \
    libncurses5-dev \
    libgmp-dev \
    autoconf \
    bison \
    rustc \
    cargo \
    redis-tools \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Postgres client tools on the same major version as the db service and production (18).
# Debian trixie ships 17, and pg_dump refuses a server newer than itself, so the client comes
# from the PostgreSQL project's own apt repository. That repository carries only the newest 18.x
# release, so the client can be a few minor versions ahead of the server, which is supported.
RUN install -d /usr/share/postgresql-common/pgdg \
    && curl --fail --silent --show-error --location \
        --output /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
        https://www.postgresql.org/media/keys/ACCC4CF8.asc \
    && . /etc/os-release \
    && printf '%s\n' \
        'Types: deb' \
        'URIs: https://apt.postgresql.org/pub/repos/apt' \
        "Suites: ${VERSION_CODENAME}-pgdg" \
        'Components: main' \
        'Signed-By: /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc' \
        > /etc/apt/sources.list.d/pgdg.sources \
    && apt-get update && apt-get install -y --no-install-recommends postgresql-client-18 \
    && rm -rf /var/lib/apt/lists/*

# Install mise as vscode user
USER vscode

#
# VS Code captures the user's environment once, by running an interactive bash from its own install
# directory with VSCODE_RESOLVING_ENVIRONMENT=1, and every extension inherits the result. Extension
# shells are non-interactive and never draw a prompt, and the prompt is the only point at which full
# `mise activate` re-reads the current directory's pin. Full activation there froze the global Ruby
# on PATH for Claude Code, so `bundle exec` in a repo pinned to another version failed with
# RubyVersionMismatch (2026-11-20). Shims resolve the version from the current directory on every
# command. Interactive terminals keep full activation.
RUN curl https://mise.run | sh \
    && printf '%s\n' \
        '# Shims when VS Code resolves the environment; see .devcontainer/Dockerfile in insgt-platform.' \
        'if [ -n "$VSCODE_RESOLVING_ENVIRONMENT" ]; then' \
        '  eval "$(~/.local/bin/mise activate bash --shims)"' \
        'else' \
        '  eval "$(~/.local/bin/mise activate bash)"' \
        'fi' >> ~/.bashrc

# Install runtimes via mise
ENV PATH="/home/vscode/.local/bin:${PATH}"
# Keep Ruby on the version the Rails repos pin. setup.sh activates mise once and then runs
# `bundle install` in each repo on this version, which fails for a repo pinned to a different one.
RUN mise use -g ruby@3.4.13 \
    && mise use -g node@22

# Install global tools
SHELL ["/bin/bash", "-c"]
RUN eval "$(mise activate bash)" \
    && gem install bundler \
    && gem install foreman --no-document \
    && npm install -g @anthropic-ai/claude-code @openai/codex

# Cypress/Electron runtime dependencies
# Debian 13 (trixie) renamed several of these in the 64-bit time_t transition, hence the
# t64 suffixes — the apt line from the Cypress docs targets bookworm and will not resolve here.
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb \
    xauth \
    libgtk-3-0t64 \
    libnotify4 \
    libnss3 \
    libxss1 \
    libasound2t64 \
    libxtst6 \
    libgbm1 \
    libatk1.0-0t64 \
    libatk-bridge2.0-0t64 \
    libatspi2.0-0t64 \
    libcups2t64 \
    libdrm2 \
    libdbus-1-3 \
    libglib2.0-0t64 \
    libcairo2 \
    libpango-1.0-0 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libxfixes3 \
    libxext6 \
    libx11-xcb1 \
    libxkbcommon0 \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

USER vscode

# VS Code's extension host exports ELECTRON_RUN_AS_NODE=1, which leaks into shells it spawns
# and makes Cypress's Electron binary start as plain Node — it then rejects Cypress's own
# flags with "bad option: --no-sandbox". Inserted at line 1 rather than appended because
# stock .bashrc returns early for non-interactive shells before reaching the end.
RUN sed -i '1i unset ELECTRON_RUN_AS_NODE  # keeps Cypress'"'"'s Electron out of node mode' ~/.bashrc

# Mount points for the named volumes in docker-compose.yml. These must exist in the image and
# be vscode-owned: Docker creates a missing mount point as root, leaving it unwritable.
RUN mkdir -p /home/vscode/.cache/Cypress /home/vscode/.claude

WORKDIR /workspace
