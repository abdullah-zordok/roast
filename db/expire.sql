delete from labs_roast.workspaces where expires_at<=now();
delete from labs_roast.rate_limits where created_at < now()-interval '1 hour';
