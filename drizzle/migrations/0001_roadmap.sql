CREATE TABLE public.roadmap_phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  purpose text,
  start_day integer NOT NULL,
  end_day integer NOT NULL,
  notes text,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.roadmap_focus_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  phase_id uuid NOT NULL REFERENCES public.roadmap_phases(id) ON DELETE CASCADE,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  sort integer NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_phases TO authenticated;
GRANT ALL ON public.roadmap_phases TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_focus_items TO authenticated;
GRANT ALL ON public.roadmap_focus_items TO service_role;
ALTER TABLE public.roadmap_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_focus_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own rows" ON public.roadmap_phases FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own rows" ON public.roadmap_focus_items FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE INDEX roadmap_phases_user_idx ON public.roadmap_phases(user_id, sort);
CREATE INDEX roadmap_items_phase_idx ON public.roadmap_focus_items(phase_id, sort);
CREATE INDEX roadmap_items_user_idx ON public.roadmap_focus_items(user_id);

CREATE OR REPLACE FUNCTION public.seed_roadmap(_restore boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pid uuid; ph jsonb; i int; j int;
  defs jsonb := '[
 {"t":"Reset & regain control","p":"Reduce major distractions and establish a manageable baseline.","s":1,"e":7,"f":["Reduce triggers and exposure to pornography, Instagram, Telegram and gaming.","Clean up the phone and digital environment.","Establish a realistic sleep and wake routine.","Start meditation and basic journaling.","Resume studying and workouts at a manageable level.","Track honestly without demanding perfection."]},
 {"t":"Build consistency","p":"Turn small actions into repeatable routines.","s":8,"e":14,"f":["Make study sessions more regular.","Establish a sustainable workout schedule.","Continue meditation and journaling.","Introduce consistent Hifz and reading sessions.","Improve sleep gradually.","Practise controlling unnecessary YouTube and WhatsApp use."]},
 {"t":"Build capacity","p":"Gradually increase effort after consistency develops.","s":15,"e":21,"f":["Increase focused study time and reduce distractions during sessions.","Progress HSPU training intelligently.","Improve Hifz revision quality.","Read more consistently.","Strengthen resistance to digital temptations.","Plan days more deliberately."]},
 {"t":"Stabilize & become independent","p":"Make routines sustainable without relying on motivation.","s":22,"e":28,"f":["Follow routines with less negotiation.","Maintain study, workout, reading and Hifz commitments.","Recognize recurring triggers and handle setbacks better.","Improve time management and planned-versus-actual performance.","Identify genuinely sustainable habits."]},
 {"t":"Review & prepare for the next chapter","p":"Understand what changed and prepare a sustainable continuation.","s":29,"e":30,"f":["Compare Day 1 with Day 30.","Review study, fitness, Hifz and reading progress.","Identify distractions managed better.","Identify weak areas without self-judgment.","Create a sustainable plan for the next 30–60 days."]}
 ]'::jsonb;
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  IF _restore THEN
    DELETE FROM roadmap_focus_items WHERE user_id = uid;
    DELETE FROM roadmap_phases WHERE user_id = uid;
  ELSIF EXISTS (SELECT 1 FROM roadmap_phases WHERE user_id = uid) THEN
    RETURN false;
  END IF;
  FOR i IN 0 .. jsonb_array_length(defs) - 1 LOOP
    ph := defs -> i;
    INSERT INTO roadmap_phases(user_id, title, purpose, start_day, end_day, sort)
      VALUES (uid, ph->>'t', ph->>'p', (ph->>'s')::int, (ph->>'e')::int, i) RETURNING id INTO pid;
    FOR j IN 0 .. jsonb_array_length(ph->'f') - 1 LOOP
      INSERT INTO roadmap_focus_items(user_id, phase_id, text, sort) VALUES (uid, pid, ph->'f'->>j, j);
    END LOOP;
  END LOOP;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.seed_roadmap(boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.seed_roadmap(boolean) TO authenticated;