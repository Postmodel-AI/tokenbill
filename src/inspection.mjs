import {gitRoots} from './git.mjs';
import {inspectSources} from './scanner.mjs';

export function inspection(options){
 const {sources}=inspectSources(options);
 const numeric=options.json||options.historical||options.byAccount;
 const preview=!numeric&&!options.noOpen;
 const board=preview&&Boolean(options.apiBase||process.env.TOKENBILL_API_URL);
 const notes=[
  'This check uses file metadata only. No log contents read or report saved.',
  'A full scan parses local session files. They can contain conversations.',
  'It extracts model names, token counts, timestamps and identifiers for reconciliation.',
  'Claude summaries can contribute activity and a separate historical estimate.',
  'Claude profiles: ~/.claude, ~/.claude-api, ~/.claude_api (projects, history.jsonl and stats-cache.json).',
  'Named .claude-* and .codex-* profiles (also _ and . separators) are included. Check the inventory before scanning a shared home.',
  'Also checked when present: ~/.gemini/tmp, ~/.copilot/session-state, ~/.local/share/opencode and ~/.tokenbill/cursor.',
  options.git&&!options.noGit?'Git will look for Claude credits on your commits in '+(options.gitRoots?.length?'your selected folders':gitRoots.join(', '))+'. No Git scan during this check.':'Git history is off.',
  numeric?'Output goes to the terminal.':(options.out?'Report goes to your chosen --out path.':'Report: ~/tokenbill-'+options.year+'.html')+ '\nPreferences: ~/.config/tokenbill/preferences.json',
  preview?'Preview runs on 127.0.0.1. Keep its temporary URL private.':'No preview server for this mode.',
  board?'Online features configured. Account checks can contact the service. Public submission requires confirmation.':'No external service required for the local calculation.',
  'npm may download code before this check. Remove --verify to proceed.'
 ];
 if(options.byAccount)notes.push('Account mode reads session ownership metadata. Keep its output private.');
 return {sources,notes};
}
