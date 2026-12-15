# C Learner: content schema (v0.1)

## Layout
content/<course>/curriculum.json          topic order, stages, unlock rules
content/<course>/<topic-id>/topic.json    metadata, objectives, pass rule, activity list
content/<course>/<topic-id>/lesson.md     teaching text (Markdown)
content/<course>/<topic-id>/activities/   one JSON file per activity

## curriculum.json
topics[]: id, title, stage (1-4), stage_name, unlock_after (previous topic id or null), status (ready | planned)

## topic.json
id, title, stage, prerequisites[], estimated_minutes, learning_objectives[],
pass_rule { min_score_percent, all_required_must_pass }, activities[] (ids in order)

## Activity types
quiz            prompt, options[], answer (index), explanation
predict_output  prompt, code, options[], answer (index), explanation
fix_bug         prompt, starter_code, tests[], reference_solution
code            prompt, starter_code, tests[], reference_solution
mini_program    same as code; larger, combines the topic

Common fields: id, type, title, required (bool), difficulty (easy|medium|hard), points, hints[3]
tests[]: input (stdin), expected_output (stdout), hidden (bool)

## Unlock rule
A topic is complete when: score >= pass_rule.min_score_percent of total points
AND every activity with required=true is passed.
The next topic (unlock_after) then becomes available.

## Hint ladder (used by the AI tutor in Phase 5)
hints[0] nudge, hints[1] bigger clue, hints[2] near-answer. Full solution is never shown automatically.

## Checking content
python3 validate.py   compiles every reference_solution with gcc and runs its tests
