CREATE TABLE public.schema_state (
  version integer PRIMARY KEY,
  maintenance boolean NOT NULL DEFAULT false
);

INSERT INTO public.schema_state (version) VALUES (1);
GRANT SELECT ON public.schema_state TO pad;
