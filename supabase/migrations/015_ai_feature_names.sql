-- Widen ai_usage_events.feature check: stages 4.2-4.6 + widget use descriptive names
-- rejected by migration 012's original 4-value constraint (root cause of AI unavailable).
alter table ai_usage_events drop constraint if exists ai_usage_events_feature_check;
alter table ai_usage_events add constraint ai_usage_events_feature_check check(feature in(
 'suggested_reply','summarise','language_assist','structured_extract',
 'lead_assistant','smart_followup','property_matching','communication_assistant','agency_insights','ai_widget'));
