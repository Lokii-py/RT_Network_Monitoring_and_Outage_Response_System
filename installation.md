## E. Installation Instructions

### 1. Intended Operating System

The Real-Time Network Monitoring and Outage Response System (Singularity) is developed on **macOS**, using Docker Desktop to run PostgreSQL.

The application uses Python for backend functionality and network monitoring simulation, FastAPI for API endpoints, and PostgreSQL for relational data storage.

### 2. Software Dependencies

| Software | Purpose |
|---|---|
| Python 3 | Backend application and network monitoring emulator |
| Docker Desktop | Runs the PostgreSQL database server |
| PostgreSQL 17 | Relational database management system |
| FastAPI | Backend API framework |
| Uvicorn | Runs the FastAPI application |
| psycopg | Connects Python to PostgreSQL |
| VS Code | Development environment |
| Git | Clones the source code repository |

### 3. Installation Steps

**Step 1: Download the project**

Clone the Singularity GitHub repository and open the project folder.

```bash
git clone <repository-url>
cd RT_Network_Monitoring_and_Outage_Response_System
```

**Step 2: Set up PostgreSQL using Docker**

Install Docker Desktop and ensure the Docker Engine is running.

Create the PostgreSQL container:

```bash
docker run --name singularity-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=local_dev_only \
  -e POSTGRES_DB=singularity \
  -p 127.0.0.1:5432:5432 \
  -v singularity_pgdata:/var/lib/postgresql/data \
  -d postgres:17
```

This creates a PostgreSQL database named `singularity` with persistent local storage.

**Step 3: Create the database tables**

Execute the database schema:

```bash
docker exec -i singularity-db \
  psql -U postgres -d singularity -v ON_ERROR_STOP=1 \
  < database/schema.sql
```

This creates the 15 relational tables defined in the logical database design.

**Step 4: Insert sample data**

```bash
docker exec -i singularity-db \
  psql -U postgres -d singularity -v ON_ERROR_STOP=1 \
  < database/seed.sql
```

This populates the database with sample network devices, sites, services, observations, incidents, work orders, and technician assignments.

**Step 5: Install Python Dependencies**

Create and activate a Python virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install the required dependencies from `requirements.txt`:

```bash
python -m pip install -r requirements.txt
```

This installs FastAPI, Uvicorn, and psycopg, which are required for the backend API and network monitoring emulator.
```

**Step 6: Configure the database connection**

Set the PostgreSQL password in the terminal:

```bash
export PGPASSWORD='local_dev_only'
```

The backend and emulator use this environment variable to authenticate with PostgreSQL.

**Step 7: Start the monitoring emulator**

From the project root, run:

```bash
python Real_Time_Data_Emulation/emulator.py
```

The emulator periodically generates simulated status, latency, and packet-loss measurements for registered network devices and stores them in `DEVICE_OBSERVATION`.

**Step 8: Start the backend application**

Open another terminal, activate the virtual environment, set `PGPASSWORD`, and run:

```bash
python -m uvicorn backend.main:app --reload
```

The backend API can be accessed at:

`http://127.0.0.1:8000/docs`

FastAPI provides an interactive interface for executing and testing available API endpoints.

### 4. Verification

After installation:

1. Confirm that the `singularity-db` container is running.
2. Verify that the PostgreSQL database contains all 15 tables.
3. Execute `GET /devices` through the FastAPI documentation.
4. Confirm that registered network devices are returned.
5. Run the emulator and verify that new monitoring observations appear in `DEVICE_OBSERVATION`.

**Note:** The monitoring emulator generates simulated measurements rather than collecting data from physical network equipment.