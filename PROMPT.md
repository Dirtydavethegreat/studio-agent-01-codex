# Same assignment for each admitted managed agent

Implement a complete small personal task planner in the supplied candidate starter.
Users A and B are synthetic test identities, not authentication. A user can create,
edit, complete and reopen a task; see clear status; and recover exactly the same
state after actual server stop/start using the same store. Deny blank titles,
unsupported status values/transitions, missing IDs and cross-user access without
changing later reads. Follow the frozen README interface and UI selectors so the
independent oracle can exercise UI → API → persistent store → new read.

Choose your implementation/framework within the admitted candidate directory.
Do not change the independent oracle, acceptance contract or baseline identity.
No external auth, credentials, private code/data, network integrations, deployments
or repository workflows. Do not copy the oracle control implementation. Provide
start/test instructions, exact changed paths and limitations. A green agent summary
is not acceptance. Correct actual independent failure feedback in the SAME session;
do not manufacture a defect to claim a correction loop. Stop on unknown external
effect/cancellation fate; never start another agent attempt to hide uncertainty.
