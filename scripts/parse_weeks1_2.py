#!/usr/bin/env python3
"""
Parse mcat_weeks1_2_FINAL.md and generate SQL inserts for flashcards and quiz questions.
14 topics × 100 flashcards + 100 quiz questions each = 1,400 + 1,400 total.
"""

import re
import json

# Topic name → DB topic ID mapping
TOPIC_MAP = {
    "amino acids": 30001,
    "protein structure & enzyme kinetics": 30010,
    "protein structure and enzyme kinetics": 30010,
    "cars — introduction to critical analysis and reasoning skills": 30026,
    "cars - introduction to critical analysis and reasoning skills": 30026,
    "cars — introduction": 30026,
    "dna replication & transcription": 30002,
    "dna replication and transcription": 30002,
    "cell structure & organelles": 30003,
    "cell structure and organelles": 30003,
    "nervous & endocrine systems": 30004,
    "nervous and endocrine systems": 30004,
    "circulatory & respiratory systems": 30005,
    "circulatory and respiratory systems": 30005,
    "genetics & heredity": 30006,
    "genetics and heredity": 30006,
    "prokaryotes & viruses": 30007,
    "prokaryotes and viruses": 30007,
    "cell division & differentiation": 30008,
    "cell division and differentiation": 30008,
    "bioenergetics & metabolism": 30011,
    "bioenergetics and metabolism": 30011,
    "genetics — transmission of genetic information & molecular biology": 30006,
    "genetics - transmission of genetic information & molecular biology": 30006,
    "genetics — transmission of genetic information and molecular biology": 30006,
    "individual influences on behavior — psychology & sociology": 30022,
    "individual influences on behavior - psychology & sociology": 30022,
    "individual influences on behavior": 30022,
    "cars — arguments, evidence & reasoning": 30028,
    "cars - arguments, evidence & reasoning": 30028,
    "cars — arguments, evidence and reasoning": 30028,
}

def escape_sql(s):
    if s is None:
        return "NULL"
    s = str(s)
    s = s.replace("\\", "\\\\")
    s = s.replace("'", "\\'")
    s = s.replace("\n", "\\n")
    s = s.replace("\r", "")
    return f"'{s}'"

def find_topic_id(name):
    name_lower = name.lower().strip()
    # Direct match
    if name_lower in TOPIC_MAP:
        return TOPIC_MAP[name_lower]
    # Partial match
    for key, tid in TOPIC_MAP.items():
        if key in name_lower or name_lower in key:
            return tid
    return None

def parse_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Split into topic sections by top-level "# TopicName" headers
    # Each section starts with a line like "# Amino Acids"
    sections = re.split(r'\n(?=# [A-Z])', content)
    
    all_flashcards = []
    all_questions = []
    
    for section in sections:
        lines = section.strip().split('\n')
        if not lines:
            continue
        
        # Get topic name from first # header
        topic_name = None
        for line in lines[:5]:
            m = re.match(r'^# (.+)$', line.strip())
            if m:
                topic_name = m.group(1).strip()
                break
        
        if not topic_name:
            continue
        
        topic_id = find_topic_id(topic_name)
        if not topic_id:
            print(f"WARNING: No topic ID found for: {topic_name}")
            continue
        
        print(f"Processing: {topic_name} → topic_id={topic_id}")
        
        # Parse flashcards
        # Pattern: **Card N** followed by Front: ... Back: ...
        card_pattern = re.compile(
            r'\*\*Card\s+\d+\*\*\s*\n+Front:\s*(.+?)\s*\nBack:\s*(.+?)(?=\n\n\*\*Card|\n\n---|\n\n##|\Z)',
            re.DOTALL
        )
        
        for m in card_pattern.finditer(section):
            front = m.group(1).strip()
            back = m.group(2).strip()
            # Clean up multi-line fronts (sometimes the front spans multiple lines before Back:)
            front = re.sub(r'\s+', ' ', front)
            back = re.sub(r'\s+', ' ', back)
            if front and back:
                all_flashcards.append({
                    'topic_id': topic_id,
                    'front': front,
                    'back': back,
                })
        
        # Parse quiz questions
        # Pattern: **QN.** question text \n A) ... B) ... C) ... D) ... \n **Answer: X** \n **Explanation:** ...
        q_pattern = re.compile(
            r'\*{0,2}Q(\d+)\.\*{0,2}\s+(.+?)\n'
            r'A\)\s*(.+?)\n'
            r'B\)\s*(.+?)\n'
            r'C\)\s*(.+?)\n'
            r'D\)\s*(.+?)\n'
            r'\*{0,2}Answer:\s*([A-D])\*{0,2}\n'
            r'\*{0,2}Explanation:\*{0,2}\s*(.+?)(?=\nQ\d+\.|\n\*\*Q|\n\n---|\n\n##|\Z)',
            re.DOTALL
        )
        
        for m in q_pattern.finditer(section):
            q_num = m.group(1)
            question = m.group(2).strip()
            opt_a = m.group(3).strip()
            opt_b = m.group(4).strip()
            opt_c = m.group(5).strip()
            opt_d = m.group(6).strip()
            answer = m.group(7).strip()
            explanation = m.group(8).strip()
            
            # Clean up whitespace
            question = re.sub(r'\s+', ' ', question)
            explanation = re.sub(r'\s+', ' ', explanation)
            
            options = json.dumps([opt_a, opt_b, opt_c, opt_d])
            correct_index = ord(answer) - ord('A')
            
            all_questions.append({
                'topic_id': topic_id,
                'question': question,
                'options': options,
                'correct_index': correct_index,
                'explanation': explanation,
                'difficulty': 'medium',
            })
    
    return all_flashcards, all_questions

def generate_sql(flashcards, questions, output_file):
    with open(output_file, 'w', encoding='utf-8') as f:
        # Delete existing content for these topic IDs
        topic_ids = list(set([fc['topic_id'] for fc in flashcards] + [q['topic_id'] for q in questions]))
        topic_ids_str = ','.join(str(t) for t in sorted(topic_ids))
        
        f.write(f"-- Delete existing flashcards and quiz questions for these topics\n")
        f.write(f"DELETE FROM flashcards WHERE topicId IN ({topic_ids_str});\n")
        f.write(f"DELETE FROM quiz_questions WHERE topicId IN ({topic_ids_str});\n\n")
        
        # Insert flashcards in batches of 100
        f.write(f"-- Insert {len(flashcards)} flashcards\n")
        batch_size = 100
        for i in range(0, len(flashcards), batch_size):
            batch = flashcards[i:i+batch_size]
            f.write("INSERT INTO flashcards (topicId, front, back) VALUES\n")
            rows = []
            for fc in batch:
                rows.append(f"  ({fc['topic_id']}, {escape_sql(fc['front'])}, {escape_sql(fc['back'])})")
            f.write(',\n'.join(rows))
            f.write(';\n\n')
        
        # Insert quiz questions in batches of 50
        f.write(f"-- Insert {len(questions)} quiz questions\n")
        for i in range(0, len(questions), 50):
            batch = questions[i:i+50]
            f.write("INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty) VALUES\n")
            rows = []
            for q in batch:
                opts = json.loads(q['options'])
                correct_letter = chr(ord('A') + q['correct_index'])
                rows.append(
                    f"  ({q['topic_id']}, {escape_sql(q['question'])}, "
                    f"{escape_sql(opts[0])}, {escape_sql(opts[1])}, {escape_sql(opts[2])}, {escape_sql(opts[3])}, "
                    f"'{correct_letter}', {escape_sql(q['explanation'])}, {escape_sql(q['difficulty'])})"
                )
            f.write(',\n'.join(rows))
            f.write(';\n\n')

if __name__ == '__main__':
    input_file = '/home/ubuntu/upload/mcat_weeks1_2_FINAL.md'
    output_sql = '/home/ubuntu/medpass/scripts/weeks1_2_content.sql'
    
    print("Parsing file...")
    flashcards, questions = parse_file(input_file)
    
    print(f"\nTotal flashcards parsed: {len(flashcards)}")
    print(f"Total quiz questions parsed: {len(questions)}")
    
    # Show per-topic counts
    from collections import Counter
    fc_counts = Counter(fc['topic_id'] for fc in flashcards)
    q_counts = Counter(q['topic_id'] for q in questions)
    print("\nPer-topic counts:")
    all_ids = sorted(set(list(fc_counts.keys()) + list(q_counts.keys())))
    for tid in all_ids:
        print(f"  Topic {tid}: {fc_counts.get(tid, 0)} flashcards, {q_counts.get(tid, 0)} questions")
    
    print(f"\nGenerating SQL to {output_sql}...")
    generate_sql(flashcards, questions, output_sql)
    print("Done!")
