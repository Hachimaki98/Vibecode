Title: Wave Rider - Technical Design Document (TDD) Version: 1.0
1. Technical Architecture & Stack

To ensure broad compatibility and high performance in the browser, we will use a standard WebGL stack.

    Language: TypeScript (Strongly recommended for type safety in complex physics math).

    Rendering Engine: Three.js.

        Why: Mature ecosystem, excellent shader support (needed for water), and huge community resources.

    Physics Engine: Cannon-es (a maintained fork of Cannon.js).

        Why: Lightweight, written in JS (easier debugging than Ammo.js/WASM for this scale), and integrates well with Three.js meshes.

    Build Tool: Vite (for fast HMR and optimized production builds).

2. The Water Simulation (The "Secret Sauce")

This is the most critical technical component. We cannot use a standard flat plane.

    Visual Representation (GPU):

        Use a Custom ShaderMaterial in Three.js.

        Implement Gerstner Waves algorithm in the Vertex Shader. This allows us to displace vertices to simulate rolling waves without heavy CPU cost.

        Fragment Shader: Handle reflection, refraction, and foam edges based on wave height.

    Physical Representation (CPU):

        The physics engine (Cannon-es) needs to know where the water is to apply buoyancy.

        We must implement a simplified version of the Gerstner Wave algorithm in JavaScript/TypeScript on the CPU.

        Sync: On every physics frame, query the CPU wave function at the player's (x,z) coordinates to get the water height (y).

3. Vehicle Physics Implementation

The Jet Ski is not a car; it does not have wheels on the ground.

    RigidBody: The Jet Ski is a floating rigid body with a specific mass and drag coefficient.

    Buoyancy Model:

        Instead of one single float point, use 4 distinct "float points" at the corners of the hull.

        Calculate the depth of each point relative to the wave height.

        Apply an upward force (Lift) at each point proportional to its submersion depth. This simulates pitch (rocking front-to-back) and roll (rocking side-to-side) naturally.

    Propulsion:

        Apply forward force relative to the craft's local rotation.

        Steering applies torque to rotate the body.

        Drift: Reduce lateral friction to allow the back end to slide out during tight turns.

4. Game Loop & State Management

    State Machine:

        MenuState: Intro screen, settings.

        RaceState: The active gameplay loop.

        ResultState: Post-race summary and replays.

    Buoy Logic:

        Buoys are static triggers (sensors) in the physics world.

        Logic: Check if the player passes the buoy plane. Compare PlayerPosition vs BuoyPosition to determine if they passed on the Left or Right.

5. Optimization Strategy (Web Constraints)

    LOD (Level of Detail): Reduce the polygon count of the water mesh as it gets further from the camera.

    Object Pooling: Pre-load water spray particles and sound effects to avoid garbage collection stutters during the race.

    Mobile Support: Implement an on-screen virtual joystick and throttle button if a touch event is detected.

6. Development Milestones

    Prototype: A cube floating on a sine-wave ocean (Basic Buoyancy).

    Alpha: A controllable jet ski mesh on Gerstner waves with one buoy type.

    Beta: Full track implementation, UI, and sound.

    Gold: Performance tuning and cross-browser testing.