-- create courses table
CREATE TABLE courses (
    id serial PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description text,
    difficulty text NOT NULL,
    lesson_count INT NOT NULL DEFAULT 0,
    created_at timestamptz not null default now()
);

-- create lessons table, many lessons in one course
CREATE TABLE lessons (
    id text PRIMARY KEY,
    course_id int REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description text,
    exercise_count INT NOT NULL DEFAULT 0,
    created_at timestamptz not null default now()
);

-- create sections table, many sections in one lesson
CREATE TABLE sections(
    id SERIAL PRIMARY KEY,
    lesson_id text REFERENCES lessons(id) ON DELETE CASCADE,
    heading VARCHAR(255),
    image TEXT,
    paragraphs TEXT[],
    list TEXT[]
);

-- create exercises table, many exercises in one lesson
CREATE TABLE exercises(
    id text PRIMARY KEY,
    lesson_id text REFERENCES lessons(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    legend TEXT,
    correct_answer VARCHAR(255) NOT NULL
);

-- create exercises_data table, many data in one exercise
CREATE TABLE exercises_data(
    id SERIAL PRIMARY KEY,
    exercise_id text REFERENCES exercises(id) ON DELETE CASCADE,
    time DATE NOT NULL,
    open NUMERIC NOT NULL,
    close NUMERIC NOT NULL,
    high NUMERIC NOT NULL,
    low NUMERIC NOT NULL
);

-- create exercises_options table, many options in one exercise
CREATE TABLE exercises_options(
    id SERIAL PRIMARY KEY,
    exercise_id text REFERENCES exercises(id) ON DELETE CASCADE,
    value text NOT NULL,
    label text NOT NULL
);

-- create bridge table between users and courses
CREATE TABLE users_courses(
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    course_id int NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    progress INT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, course_id)
);

-- create bridge table between users and exercises
CREATE TABLE users_exercises(
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exercise_id text NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    progress INT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, exercise_id)
);