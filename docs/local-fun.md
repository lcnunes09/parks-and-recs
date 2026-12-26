# Local fun: a small model on your own computer

Local fun lets the office write its small talk, thoughts and thank-yous with a model that runs on **your own
computer**, in its own locked-down Docker container. A local line costs no money and uses none of the paid
allowances. It is **off until you turn it on** in the office, and one click turns it off again.

What it never does, and no setting changes this:

- The container has **no way out to the internet** once the model is downloaded, and **no access to any of your
  folders**.
- The office only talks to a service on **this computer** (`127.0.0.1`). Any other address is refused.
- The model only ever gets the same plain facts the paid model gets (names, jobs, mood, place, time of day, day
  counts). Never prompts, replies, code, file names, project names or secrets.
- Whatever the model writes is only shown. It is never run, opened or followed. Lines with a link, a command, a
  path or something shaped like a secret are dropped.
- The office never installs, starts or downloads anything by itself. Every step below is yours to run.

This guide uses its own container, so it never touches a model service you already run for another project.

## What you need

- Docker, running (on Windows: Docker Desktop with WSL integration on, then work in your Ubuntu terminal).
- A graphics card with about 16 GB of video memory (an RTX-class card), with Docker's GPU support working.
- About 10 GB of free disk space for the model.

The steps were written from the service's documentation and have not been run for you yet. Step 6 and the speed test
show whether they worked; if one fails, stop and tell the thread that built this.

## Set up (once)

Copy each block into your Ubuntu terminal, one at a time.

**1. Check Docker and the graphics card**

```sh
docker version --format '{{.Server.Version}}'
docker run --rm --gpus all ubuntu nvidia-smi
```

The second command should print a table naming your card. If it does not, fix Docker's GPU support first.

**2. Make the closed-off network and the model storage**

```sh
docker network create --internal parks-recs-inner
docker volume create parks-recs-models
```

`--internal` is what removes the way out: containers on this network cannot reach the internet.

**3. Download the model (the only step that uses the internet)**

This runs a short-lived container that only downloads model files into the storage, then disappears. Nothing of
yours is mounted into it.

```sh
docker run --rm -v parks-recs-models:/root/.ollama --entrypoint sh ollama/ollama \
  -c 'ollama serve & sleep 8; ollama pull qwen3:14b; kill %1'
```

The model name is a setting (`LOCAL_LLM_MODEL` in `office.env`), because good model names change quickly. Whatever
you pull here, use the same name there.

**4. Start the model service, closed off**

```sh
docker run -d --name parks-recs-ollama --restart unless-stopped \
  --gpus all --network parks-recs-inner \
  --cap-drop ALL --security-opt no-new-privileges --memory 16g \
  -v parks-recs-models:/root/.ollama \
  ollama/ollama
```

No published port, no host folders, no extra privileges, a memory limit, and no internet.

**5. Open one small door to this computer only**

A second tiny container forwards a port that exists **only on `127.0.0.1`** to the model service. It runs nothing but
the forwarder.

```sh
docker run -d --name parks-recs-door --restart unless-stopped \
  --cap-drop ALL --security-opt no-new-privileges \
  -p 127.0.0.1:11435:11434 \
  alpine/socat TCP-LISTEN:11434,fork,reuseaddr TCP:parks-recs-ollama:11434
docker network connect parks-recs-inner parks-recs-door
```

Port 11435 is used so it does not clash with a model service you already run on the usual port 11434.

**6. Check it**

```sh
curl -s http://127.0.0.1:11435/v1/models
docker exec parks-recs-ollama bash -c 'timeout 5 bash -c "</dev/tcp/1.1.1.1/53" && echo REACHABLE || echo BLOCKED'
```

The first should list `qwen3:14b`. The second must say `BLOCKED`. If it says `REACHABLE`, run
[Remove it](#stop-and-remove) and do not turn Local fun on.

## Test the speed

```sh
docker exec -it parks-recs-ollama ollama run qwen3:14b --verbose "Say good morning to a coworker in one short sentence."
docker exec parks-recs-ollama ollama ps
```

- In the first output, find the line **`eval rate:`** (tokens per second). Send that number to the thread; it sets
  the daily cap and how often the office writes. Roughly 30 or more is comfortable.
- In the second, the `PROCESSOR` column should say **`100% GPU`**. If it says CPU, the card is not being used and
  lines will be slow.

## Turn it on in the office

1. Add these two lines to `~/.parks-and-recs/office.env` only if you changed the defaults (they are not secrets):

   ```
   LOCAL_LLM_URL=http://127.0.0.1:11435
   LOCAL_LLM_MODEL=qwen3:14b
   LOCAL_DAILY_CAP=300
   ```

   `LOCAL_DAILY_CAP` is the most lines the office writes locally per day. Restart the office after changing them.

2. Use the Local fun switch on the Control tower and choose **Back up the paid model** or **Replace the paid
   model**, then press **Check**. The card with the switch arrives with the screens in a following change; until
   then Local fun stays off.

If the service is not running (for example Docker has not started after a restart), the chip says **Not available**
and the office carries on with the paid model or its written lines, with no error shown.

## Stop and remove

Stop it (the office falls back quietly):

```sh
docker stop parks-recs-door parks-recs-ollama
```

Start it again later with `docker start parks-recs-ollama parks-recs-door`.

Remove everything, including the downloaded model:

```sh
docker rm -f parks-recs-door parks-recs-ollama
docker volume rm parks-recs-models
docker network rm parks-recs-inner
```

## Free-time choices (no screens yet)

With **Let agents do what they like in free time** on (it needs Local fun on, and is off by default), a free agent
asks the local model for one short sentence about what it feels like doing. The model only writes text. The office
reads it, screens it, and decides how to show it; nothing the model writes is ever run, opened or sent.

- **What is kept** (in `free-time.json` beside `local-fun.json`): each agent's diary (cleaned labels, at most 20),
  open wants (at most 3, 90 minutes), requests for the owner, the last 50 choices for the Free-time log, the hour's
  chat counts, and a count of refused wishes (never the words).
- **Requests are notes.** A wish that reaches outside the office (a message, a file, a web page, a purchase, a real
  place, a new tool) is filed as a request: 3 per agent per day, none while the same one is open, 7 days to expire,
  snooze comes back once after a day. Accept, Decline and Snooze change only the request's state.
- **Chat limits for local lines:** 12 an hour overall, 3 per pair, 100 characters, each line checked again.
- **Cost:** local calls only, under the same daily cap; one wish at a time, 3 minutes between one agent's wishes,
  at most 40 wishes per agent per day. The paid model is never called on these paths.
- **Turning a switch off** drops any answer still on its way, and agents go back to the usual dice at once.

To change a limit, edit `FREE_TIME` in `packages/core/src/free-time/config.ts`. To teach the office a new activity,
add a row to the table in `packages/core/src/free-time/categories.ts`.
