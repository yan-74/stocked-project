CREATE TABLE courses (
    id serial PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description text,
    difficulty text NOT NULL,
    lesson_count INT NOT NULL DEFAULT 0,
    created_at timestamptz not null default now()
);

CREATE TABLE lessons (
    id text PRIMARY KEY,
    course_id int REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description text,
    exercise_count INT NOT NULL DEFAULT 0,
    created_at timestamptz not null default now()
);

CREATE TABLE sections(
    id SERIAL PRIMARY KEY,
    lesson_id INT REFERENCES lessons(id) ON DELETE CASCADE,
    heading VARCHAR(255),
    image TEXT,
    paragraphs TEXT[],
    list TEXT[]
)

CREATE TABLE exercises(
    id text PRIMARY KEY,
    lesson_id INT REFERENCES lessons(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    legend TEXT
    correct_answer VARCHAR(255) NOT NULL
)

CREATE TABLE exercises_data(
    id SERIAL PRIMARY KEY,
    exercise_id text REFERENCES exercises(id) ON DELETE CASCADE,
    time DATE NOT NULL,
    open INT NOT NULL,
    close INT NOT NULL,
    high INT NOT NULL,
    low INT NOT NULL,
)

CREATE TABLE exercises_options(
    id SERIAL PRIMARY KEY,
    exercise_id text REFERENCES exercises(id) ON DELETE CASCADE,
    value text NOT NULL,
    label text NOT NULL
)